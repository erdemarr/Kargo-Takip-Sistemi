"""
Kargo Rota Optimizasyonu - Genetik Algoritma
Vehicle Routing Problem (VRP) Çözümü

Bu modül iki ana problemi çözer:
1. Sınırsız Araç Problemi: Minimum maliyetle kaç araç gerekir?
2. Belirli Sayıda Araç Problemi: Verilen araçlarla optimum rota
"""

import random
import copy
import math
from typing import List, Dict, Tuple

# ============================================================
# VERİ YAPILARI
# ============================================================

class Station:
    """İstasyon bilgisi"""
    def __init__(self, station_id, name, cargo_count, total_weight):
        self.id = station_id
        self.name = name
        self.cargo_count = cargo_count
        self.total_weight = total_weight

class Vehicle:
    """Araç bilgisi"""
    def __init__(self, vehicle_id, name, capacity, is_rented=False, rental_cost=0):
        self.id = vehicle_id
        self.name = name
        self.capacity = capacity
        self.is_rented = is_rented
        self.rental_cost = rental_cost

class Route:
    """Bir aracın rotası"""
    def __init__(self, vehicle, stations=None):
        self.vehicle = vehicle
        self.stations = stations if stations else []
        self.total_weight = 0
        self.total_distance = 0
        self.total_cost = 0
    
    def add_station(self, station, distance_matrix):
        """Rotaya istasyon ekle"""
        if self.total_weight + station.total_weight <= self.vehicle.capacity:
            self.stations.append(station)
            self.total_weight += station.total_weight
            self._calculate_cost(distance_matrix)
            return True
        return False
    
    def _calculate_cost(self, distance_matrix):
        """Rota maliyetini hesapla"""
        if not self.stations:
            self.total_distance = 0
            self.total_cost = self.vehicle.rental_cost
            return
        
        # İzmit (12) başlangıç noktası
        START_STATION = 12
        distance = 0
        
        # İzmit -> İlk İstasyon
        distance += distance_matrix.get((START_STATION, self.stations[0].id), 0)
        
        # İstasyonlar arası
        for i in range(len(self.stations) - 1):
            from_id = self.stations[i].id
            to_id = self.stations[i + 1].id
            distance += distance_matrix.get((from_id, to_id), 0)
        
        # Son İstasyon -> İzmit
        distance += distance_matrix.get((self.stations[-1].id, START_STATION), 0)
        
        self.total_distance = distance
        self.total_cost = distance + self.vehicle.rental_cost  # 1 birim/km
    
    def is_valid(self):
        """Rota geçerli mi? (Kapasite kontrolü)"""
        return self.total_weight <= self.vehicle.capacity

# ============================================================
# GENETİK ALGORİTMA - KROMOZOM
# ============================================================

class Chromosome:
    """Genetik algoritma için kromozom (çözüm)"""
    def __init__(self, routes: List[Route]):
        self.routes = routes
        self.fitness = 0
        self.total_cost = 0
        self.covered_stations = set()
        
    def calculate_fitness(self, distance_matrix, problem_type='unlimited'):
        """Fitness değerini hesapla (düşük maliyet = yüksek fitness)"""
        total_cost = 0
        total_cargo_count = 0
        covered_stations = set()
        
        for route in self.routes:
            route._calculate_cost(distance_matrix)
            total_cost += route.total_cost
            
            for station in route.stations:
                covered_stations.add(station.id)
                total_cargo_count += station.cargo_count
        
        self.total_cost = total_cost
        self.covered_stations = covered_stations
        
        if problem_type == 'unlimited':
            # Sınırsız araç: Minimum maliyet hedefi
            self.fitness = 10000 / (total_cost + 1)
        else:
            # Belirli sayıda araç: Maksimum kargo + Minimum maliyet
            penalty = 0
            for route in self.routes:
                if not route.is_valid():
                    penalty += 10000  # Kapasite aşımı için ceza
            
            # Fitness = Kargo sayısı * 100 - Maliyet - Ceza
            self.fitness = (total_cargo_count * 100) - total_cost - penalty
        
        return self.fitness
    
    def copy(self):
        """Kromozom kopyası oluştur"""
        new_routes = [Route(r.vehicle, r.stations[:]) for r in self.routes]
        return Chromosome(new_routes)

# ============================================================
# GENETİK ALGORİTMA - ANA SINIF
# ============================================================

class GeneticAlgorithmVRP:
    """Genetik Algoritma ile VRP Çözücü"""
    
    def __init__(self, stations, vehicles, distance_matrix, problem_type='unlimited'):
        self.stations = stations
        self.vehicles = vehicles
        self.distance_matrix = distance_matrix
        self.problem_type = problem_type
        
        # GA Parametreleri
        self.population_size = 100
        self.generations = 200
        self.mutation_rate = 0.15
        self.crossover_rate = 0.8
        self.elite_size = 10
        
    def create_random_solution(self):
        """Rastgele başlangıç çözümü oluştur"""
        routes = []
        available_stations = self.stations[:]
        random.shuffle(available_stations)
        
        # Her araç için rota oluştur
        for vehicle in self.vehicles:
            route = Route(vehicle)
            
            # Kapasiteye sığacak kadar istasyon ekle
            i = 0
            while i < len(available_stations):
                station = available_stations[i]
                if route.add_station(station, self.distance_matrix):
                    available_stations.pop(i)
                else:
                    i += 1
            
            if route.stations:  # Boş rota ekleme
                routes.append(route)
        
        return Chromosome(routes)
    
    def create_initial_population(self):
        """Başlangıç popülasyonu oluştur"""
        population = []
        for _ in range(self.population_size):
            chromosome = self.create_random_solution()
            chromosome.calculate_fitness(self.distance_matrix, self.problem_type)
            population.append(chromosome)
        return population
    
    def selection(self, population):
        """Turnuva seçimi"""
        tournament_size = 5
        tournament = random.sample(population, tournament_size)
        return max(tournament, key=lambda x: x.fitness)
    
    def crossover(self, parent1, parent2):
        """Çaprazlama (Order Crossover - OX)"""
        if random.random() > self.crossover_rate:
            return parent1.copy(), parent2.copy()
        
        # Basitleştirilmiş çaprazlama: İstasyonları karıştır
        all_stations_p1 = []
        all_stations_p2 = []
        
        for route in parent1.routes:
            all_stations_p1.extend(route.stations)
        for route in parent2.routes:
            all_stations_p2.extend(route.stations)
        
        # Crossover noktası
        if len(all_stations_p1) > 1:
            point = random.randint(1, len(all_stations_p1) - 1)
            
            child1_stations = all_stations_p1[:point] + [s for s in all_stations_p2 if s not in all_stations_p1[:point]]
            child2_stations = all_stations_p2[:point] + [s for s in all_stations_p1 if s not in all_stations_p2[:point]]
            
            child1 = self._create_solution_from_stations(child1_stations)
            child2 = self._create_solution_from_stations(child2_stations)
            
            return child1, child2
        
        return parent1.copy(), parent2.copy()
    
    def mutate(self, chromosome):
        """Mutasyon: İki istasyonun yerini değiştir veya rotalar arası taşı"""
        if random.random() > self.mutation_rate:
            return
        
        mutation_type = random.choice(['swap', 'move'])
        
        if mutation_type == 'swap' and len(chromosome.routes) > 0:
            # Aynı rota içinde iki istasyonun yerini değiştir
            route = random.choice(chromosome.routes)
            if len(route.stations) > 1:
                i, j = random.sample(range(len(route.stations)), 2)
                route.stations[i], route.stations[j] = route.stations[j], route.stations[i]
        
        elif mutation_type == 'move' and len(chromosome.routes) > 1:
            # Bir istasyonu başka rotaya taşı
            from_route = random.choice(chromosome.routes)
            to_route = random.choice([r for r in chromosome.routes if r != from_route])
            
            if from_route.stations:
                station = random.choice(from_route.stations)
                if to_route.total_weight + station.total_weight <= to_route.vehicle.capacity:
                    from_route.stations.remove(station)
                    from_route.total_weight -= station.total_weight
                    to_route.stations.append(station)
                    to_route.total_weight += station.total_weight
    
    def _create_solution_from_stations(self, stations):
        """İstasyon listesinden çözüm oluştur"""
        routes = []
        remaining_stations = stations[:]
        
        for vehicle in self.vehicles:
            route = Route(vehicle)
            i = 0
            while i < len(remaining_stations):
                station = remaining_stations[i]
                if route.add_station(station, self.distance_matrix):
                    remaining_stations.pop(i)
                else:
                    i += 1
            
            if route.stations:
                routes.append(route)
        
        return Chromosome(routes)
    
    def optimize(self):
        """Ana optimizasyon döngüsü"""
        print(f"\n{'='*60}")
        print(f"GENETİK ALGORİTMA BAŞLIYOR")
        print(f"Problem Tipi: {self.problem_type}")
        print(f"Popülasyon: {self.population_size}, Nesil: {self.generations}")
        print(f"{'='*60}\n")
        
        # Başlangıç popülasyonu
        population = self.create_initial_population()
        
        best_solution = max(population, key=lambda x: x.fitness)
        best_fitness_history = []
        
        for generation in range(self.generations):
            # Yeni nesil
            new_population = []
            
            # Elit çözümleri koru
            population.sort(key=lambda x: x.fitness, reverse=True)
            new_population.extend([p.copy() for p in population[:self.elite_size]])
            
            # Yeni bireyler oluştur
            while len(new_population) < self.population_size:
                parent1 = self.selection(population)
                parent2 = self.selection(population)
                
                child1, child2 = self.crossover(parent1, parent2)
                
                self.mutate(child1)
                self.mutate(child2)
                
                child1.calculate_fitness(self.distance_matrix, self.problem_type)
                child2.calculate_fitness(self.distance_matrix, self.problem_type)
                
                new_population.extend([child1, child2])
            
            population = new_population[:self.population_size]
            
            # En iyi çözümü güncelle
            current_best = max(population, key=lambda x: x.fitness)
            if current_best.fitness > best_solution.fitness:
                best_solution = current_best.copy()
            
            best_fitness_history.append(best_solution.fitness)
            
            # İlerleme raporu
            if (generation + 1) % 50 == 0:
                print(f"Nesil {generation + 1}/{self.generations} - "
                      f"En İyi Maliyet: {best_solution.total_cost:.2f} - "
                      f"Fitness: {best_solution.fitness:.2f}")
        
        print(f"\n{'='*60}")
        print("OPTİMİZASYON TAMAMLANDI!")
        print(f"{'='*60}\n")
        
        return best_solution, best_fitness_history

# ============================================================
# YARDIMCI FONKSİYONLAR
# ============================================================

def print_solution(solution, distance_matrix):
    """Çözümü ekrana yazdır"""
    print("\n" + "="*60)
    print("OPTIMUM ÇÖZÜM")
    print("="*60)
    
    total_cost = 0
    total_distance = 0
    total_cargo = 0
    
    for i, route in enumerate(solution.routes, 1):
        if not route.stations:
            continue
        
        route._calculate_cost(distance_matrix)
        total_cost += route.total_cost
        total_distance += route.total_distance
        
        cargo_count = sum(s.cargo_count for s in route.stations)
        total_cargo += cargo_count
        
        print(f"\n🚚 {route.vehicle.name} (Kapasite: {route.vehicle.capacity}kg)")
        print(f"   Toplam Ağırlık: {route.total_weight:.1f}kg / {route.vehicle.capacity}kg")
        print(f"   Toplam Mesafe: {route.total_distance:.2f} km")
        print(f"   Toplam Maliyet: {route.total_cost:.2f} birim")
        print(f"   Kargo Adedi: {cargo_count}")
        
        station_names = [s.name for s in route.stations]
        print(f"   Rota: İzmit → {' → '.join(station_names)} → İzmit")
    
    print(f"\n{'='*60}")
    print(f"TOPLAM ÖZET:")
    print(f"   Kullanılan Araç: {len([r for r in solution.routes if r.stations])} adet")
    print(f"   Toplam Kargo: {total_cargo} adet")
    print(f"   Toplam Mesafe: {total_distance:.2f} km")
    print(f"   Toplam Maliyet: {total_cost:.2f} birim")
    print(f"{'='*60}\n")

# ============================================================
# TEST KODU
# ============================================================

if __name__ == "__main__":
    # Örnek mesafe matrisi (sadece test için)
    distance_matrix = {
        (12, 1): 11.2, (1, 12): 11.2,
        (12, 6): 50.6, (6, 12): 50.6,
        (1, 6): 39.7, (6, 1): 39.7,
        # ... diğer mesafeler
    }
    
    # Örnek istasyonlar (Senaryo 1)
    stations = [
        Station(1, 'Başiskele', 10, 120),
        Station(6, 'Gebze', 5, 70),
        Station(12, 'İzmit', 14, 160)
    ]
    
    # Araçlar
    vehicles = [
        Vehicle(1, 'Araç 1', 500, False, 0),
        Vehicle(2, 'Araç 2', 750, False, 0),
        Vehicle(3, 'Araç 3', 1000, False, 0)
    ]
    
    # Optimizasyon
    ga = GeneticAlgorithmVRP(stations, vehicles, distance_matrix, 'unlimited')
    solution, history = ga.optimize()
    print_solution(solution, distance_matrix)